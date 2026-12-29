# SafeEvent AI — v2 Changes

Role-based login from the database, an approval workflow for self-registration,
and fixes for the staff rename and volunteer assignment bugs. Nothing was
rebuilt: the two services, the schema and the dashboards are the ones you had
running, with targeted modifications.

---

## A. Files modified

**micro-service** (8)

```text
src/main/java/com/safeevent/micro/user/entity/User.java
src/main/java/com/safeevent/micro/user/repository/UserRepository.java
src/main/java/com/safeevent/micro/user/dto/UserResponse.java
src/main/java/com/safeevent/micro/auth/dto/AuthResponse.java
src/main/java/com/safeevent/micro/auth/dto/RegisterRequest.java
src/main/java/com/safeevent/micro/auth/service/AuthService.java
src/main/java/com/safeevent/micro/auth/controller/AuthController.java
src/main/java/com/safeevent/micro/exception/GlobalExceptionHandler.java
src/main/java/com/safeevent/micro/security/JwtUtil.java
src/main/java/com/safeevent/micro/security/JwtAuthenticationFilter.java
src/main/java/com/safeevent/micro/security/CustomUserDetailsService.java
```

**macro-service** (6)

```text
src/main/java/com/safeevent/macro/security/JwtUtil.java
src/main/java/com/safeevent/macro/security/JwtAuthenticationFilter.java
src/main/java/com/safeevent/macro/security/SafeEventPrincipal.java
src/main/java/com/safeevent/macro/volunteer/entity/Volunteer.java
src/main/java/com/safeevent/macro/volunteer/dto/VolunteerAssignmentRequest.java
src/main/java/com/safeevent/macro/volunteer/dto/VolunteerUpdateRequest.java
src/main/java/com/safeevent/macro/volunteer/dto/VolunteerResponse.java
src/main/java/com/safeevent/macro/volunteer/service/VolunteerService.java
src/main/java/com/safeevent/macro/volunteer/controller/VolunteerController.java
```

**frontend** (2)

```text
3-FRONTEND-VSCODE 2/src/app/App.jsx
3-FRONTEND-VSCODE 2/src/app/api.js
```

## B. Files created

```text
1-DATABASE-SQL/migration_v2_account_approval.sql

micro-service/.../user/entity/AccountStatus.java
micro-service/.../security/SafeEventUserDetails.java
micro-service/.../exception/AccountNotApprovedException.java
micro-service/.../auth/dto/RegistrationResponse.java
micro-service/.../admin/dto/RegistrationDecisionRequest.java
micro-service/.../admin/service/RegistrationService.java
micro-service/.../admin/controller/RegistrationController.java
```

Frontend components added inside `App.jsx` (no new files — the app is one
module by design): `AdminRegistrations`, `VolunteerAssignPanel`, `IdSelect`.

Your previous `App.jsx` and `api.js` are backed up at
`_to_delete/v1-backup/`.

---

## C. Database changes

Two changes, both in `1-DATABASE-SQL/migration_v2_account_approval.sql`. **Run
it once before restarting the services.**

**1. `users.status` gains an approval vocabulary.** No new column — the column
already existed as `VARCHAR(50) DEFAULT 'Active'`. Only its values change:

```sql
UPDATE users SET status = 'APPROVED'
 WHERE status IS NULL OR status = '' OR status = 'Active';

ALTER TABLE users
  MODIFY COLUMN status VARCHAR(20) NOT NULL DEFAULT 'PENDING';

CREATE INDEX idx_users_status ON users(status);   -- guarded in the script
```

Every seeded account migrates to `APPROVED`, so nobody gets locked out. The
default becomes `PENDING`, so a row inserted directly into MySQL without a
status is treated as unapproved rather than trusted.

**2. `volunteers.assigned_staff_id`** — the only genuinely missing relationship.

```sql
ALTER TABLE volunteers ADD COLUMN assigned_staff_id BIGINT NULL AFTER zone;

ALTER TABLE volunteers
  ADD CONSTRAINT fk_volunteers_assigned_staff
  FOREIGN KEY (assigned_staff_id) REFERENCES staff(id) ON DELETE SET NULL;
```

**No assignment table was created.** `volunteers.event_id` and `volunteers.zone`
already existed and already model volunteer → event → zone, so the existing
schema carried the assignment; only the supervising-staff link was absent.
`ON DELETE SET NULL` means removing a staff member leaves their volunteers in
place, unsupervised, rather than deleting people.

Email uniqueness needed nothing: `schema.sql` already declares
`email VARCHAR(255) NOT NULL UNIQUE`. That index plus `existsByEmail` in
`AuthService` are the two layers you asked for.

The whole script is idempotent — re-running it is safe.

---

## D. API changes

| Endpoint | Method | Service | Purpose |
|---|---|---|---|
| `/api/auth/login` | POST | micro | **Changed.** Now returns 403 with a readable message when the password is correct but the account is PENDING or REJECTED. Response gained `status`. |
| `/api/auth/register` | POST | micro | **Changed.** Returns 201 with `{userId, email, name, role, status:"PENDING", message}` and **no token**. Rejects ADMIN and VOLUNTEER with 400. |
| `/api/admin/registrations?status=` | GET | micro | **New.** Review queue. `PENDING` (default), `APPROVED`, `REJECTED` or `ALL`. ADMIN only. |
| `/api/admin/registrations/pending-count` | GET | micro | **New.** `{ "pending": n }`. ADMIN only. |
| `/api/admin/registrations/{id}/approve` | PUT | micro | **New.** PENDING/REJECTED → APPROVED. ADMIN only. |
| `/api/admin/registrations/{id}/reject` | PUT | micro | **New.** PENDING/APPROVED → REJECTED (also how access is revoked). ADMIN only. |
| `/api/volunteers/{id}/assign` | PUT | macro | **Changed.** Body is now `{zone, eventId?, assignedStaffId?, shift?}`; the redundant `volunteerId` in the body is gone. Writes four real columns. |
| `/api/volunteers/{id}` | PUT | macro | **Changed.** `assignedStaffId` accepted. |
| `/api/events/{id}/volunteers` | GET | macro | **Changed.** Each volunteer gains `assignedStaffId`, `assignedStaffName`, `assigned`. |

Nothing was removed. All 44 frontend calls are served — verified mechanically
against every controller mapping.

---

## E. Authentication flow

```text
Email + Password
   ↓  POST /api/auth/login              micro-service :8081
Find user by email                      UserRepository.findByEmail
   ↓
Verify password FIRST                   AuthenticationManager → BCrypt
   ↓  (wrong → 401 "Invalid email or password")
Check account status                    User.accountStatus()
   ↓  PENDING  → 403 "Your account is awaiting administrator approval."
   ↓  REJECTED → 403 "Your account registration has been rejected."
   ↓  APPROVED
Read role from the user record          users.role  ← the database, always
   ↓
Sign JWT: sub=email, userId, role, name, status=APPROVED
   ↓
Frontend: ROLE_MAP[res.role] → dashboard key → renders that dashboard
```

**Password before status, deliberately.** Checking status first would let anyone
discover which addresses have registrations in flight by submitting junk
passwords. For the same reason `SafeEventUserDetails.isEnabled()` always returns
true — Spring's `DaoAuthenticationProvider` runs that check *before* comparing
the password, so expressing approval through it would reintroduce the leak. The
gate lives in `AuthService.login()` and in the JWT filter instead.

**The role is never inferred from the email.** There is exactly one role
translation in the frontend (`ROLE_MAP`, one object at the top of `App.jsx`) and
it maps a value that arrived from the database. A newly approved organiser
reaches the organiser dashboard with no code change.

**Backend enforcement, not routing.** macro-service reads `role` and `status`
from the signed token and refuses anything that is not `APPROVED`. A VOLUNTEER
token calling `POST /api/events` gets 403 from Spring Security before any
controller runs; a PENDING account has no token at all.

---

## F. Registration flow

```text
Sign Up (Organiser or Staff only)
   ↓  POST /api/auth/register
Validate  →  role must be ORGANIZER or STAFF   (ADMIN / VOLUNTEER → 400)
   ↓
BCrypt hash the password
   ↓
INSERT INTO users (..., status='PENDING')      MySQL
   ↓
201 Created, NO token
   ↓
"Request submitted — awaiting administrator approval"
   ↓
Admin → Registrations → Approve
   ↓
UPDATE users SET status='APPROVED'
   ↓
User signs in → role read from record → correct dashboard
```

`ADMIN` cannot be self-registered at any layer: the sign-up form offers only two
options, `@Pattern` on the DTO rejects anything else with 400, and
`AuthService.SELF_REGISTERABLE_ROLES` refuses it even if the DTO check were
bypassed. Administrators come from `data.sql` or a direct database promotion.

Administrator accounts are also excluded from approve/reject — otherwise one
admin could lock every admin out of the system through the API.

---

## G. Staff rename fix

**Root cause — two compounding bugs in `OrgStaffDetails.handleSave`:**

```javascript
if (editId) {
    setStaff(prev => prev.map(s => s.id === editId ? { ...s, ...form } : s));
    toast.success("Staff member updated!");
}
```

1. **No API call.** The edit branch only rewrote React state. Nothing was ever
   sent to `PUT /api/staff/{id}`, so MySQL kept the old name and it reappeared
   on refresh.
2. **Wrong key.** `editId` came from `s.id`, which `mapStaff` fills with the
   *display* code (`STF-001`), not the primary key. The old backend numbered
   `staff_id` per event, so two rows could carry the same `STF-nnn` — and
   `s.id === editId` then matched whichever row came first, typically the
   earliest-created staff member. That is precisely the "renames the first staff
   member instead" symptom you saw.

**Fix:** the component now tracks `editDbId` — the `staff.id` primary key from
`mapStaff`'s `dbId` — calls `apiUpdateStaff(editDbId, payload)`, and refetches
the roster from the database. Delete had the same defect (state-only filter) and
now calls `apiDeleteStaff(dbId)` and refetches. The status toggle refetches too,
so what you see is what MySQL stored.

```text
Edit button → r.dbId (staff.id) → PUT /api/staff/{id} → StaffService.updateStaff
           → StaffRepository.save → staff table → refetch → UI
```

---

## H. Volunteer assignment fix

**Root cause:** the form was a mock.

```javascript
<FSelect label="Volunteer"      value="" onChange={() => { }} .../>
<FSelect label="Assigned Staff" value="" onChange={() => { }} .../>
<FSelect label="Assigned Zone"  value="" onChange={() => { }} .../>
<PrimaryBtn onClick={() => toast.success("Volunteer assigned successfully!")}/>
```

Every select was hardwired to an empty value with a no-op handler, so no
selection was ever held. The button called `toast.success` and nothing else — no
state, no request, no database. The success message was the entire feature.

**Fix:** a real `VolunteerAssignPanel` with held state, validation, and a
persisted write:

```text
Organiser → Staff Allocation → Volunteer Assignment
   ↓ pick volunteer (option value = volunteers.id, not the name)
   ↓ pick supervising staff (option value = staff.id)
   ↓ pick zone + optional shift
   ↓ PUT /api/volunteers/{id}/assign  {zone, eventId, assignedStaffId, shift}
   ↓ VolunteerService.assignVolunteer
   ↓ volunteers.event_id, .zone, .assigned_staff_id, .shift   ← MySQL
   ↓ reload() refetches volunteers + zones
   ↓ roster shows "Assigned · reports to <staff>", zone counts update
```

Option values are database ids, not display names — two volunteers can share a
name, an id cannot. The service also refuses to attach a volunteer to a
supervisor working a different event, which would otherwise produce a chain of
command that cannot exist.

`VolunteerResponse.assigned` is derived (`eventId != null && zone is set`), so
the roster's Assigned/Unassigned column reflects the database rather than the
client re-deriving the rule. It survives refresh because it *is* the database.

**Bonus fix:** `mapZone` hardcoded `volunteers: 0, staff: 0`, which is why every
zone showed `Vol: 0` however many people were posted there — the backend was
already counting them correctly and the frontend threw the numbers away. It now
reads `volunteersCount` / `staffCount`.

---

## I. Removed UI

The per-zone **`Staff: n`** figure is gone from the **Zone Mapping** panel in
Organiser → Staff Allocation → Volunteer Assignment. Volunteer counts and the
risk badge remain, since that panel exists to place volunteers.

Nothing else was removed. The Staff Details tab, the staff roster, staff
creation and the Admin staff page are all untouched — the request was to drop a
redundant display, not staff functionality.

---

## J. Testing

**Please read this honestly:** Maven Central is blocked from the sandbox this
session runs in, so I could not run `mvn package` or execute a single request
against your services. Every test below is one **you** need to run. What I could
verify mechanically, I did:

| Check | Result |
|---|---|
| Cross-reference over all 113 Java types — imports, class/file/package agreement, every `builder().field()`, every getter, every Spring Data derived query name, every injected bean, no cross-service imports | **Pass** |
| `App.jsx` + `api.js` compiled with esbuild (JSX parse + module resolution) | **Pass** |
| Every named import from `./api` resolves to a real export — verified the check is real by injecting a fake import and confirming it errors | **Pass** |
| All 44 `apiFetch` calls matched against all 57 controller mappings | **44/44 served** |
| Column names checked by hand against `schema.sql` | **Pass** |

That catches naming and wiring errors. It cannot catch a type error inside a
method body or a Hibernate mapping that is wrong at runtime.

### Run in this order

**1. Migration, then rebuild**

```sql
SOURCE 1-DATABASE-SQL/migration_v2_account_approval.sql;
SELECT status, COUNT(*) FROM users GROUP BY status;   -- expect 4 APPROVED
```

Then rebuild both services in Eclipse (Project → Clean, or `mvn clean package`)
and restart micro first, then macro.

> Everyone currently signed in will be logged out once. Tokens issued before
> this change carry no `status` claim and are now refused — sign in again.

**2. Login tests**

```bash
# All four seeded accounts -> 200 with their database role
for u in "admin@safeevent.in:admin123" "organizer@safeevent.in:org123" \
         "volunteer@safeevent.in:vol123" "staff@safeevent.in:staff123"; do
  curl -s -X POST http://localhost:8081/api/auth/login -H "Content-Type: application/json" \
    -d "{\"email\":\"${u%%:*}\",\"password\":\"${u##*:}\"}"; echo; done

# Wrong password -> 401     Unknown email -> 401
curl -s -o /dev/null -w "%{http_code}\n" -X POST http://localhost:8081/api/auth/login \
  -H "Content-Type: application/json" -d '{"email":"admin@safeevent.in","password":"nope"}'
```

**3. Registration + approval**

```bash
# Organiser request -> 201, status PENDING, no token
curl -s -X POST http://localhost:8081/api/auth/register -H "Content-Type: application/json" \
  -d '{"name":"Arun","email":"arun@gmail.com","password":"arun123","role":"ORGANIZER"}'

# Login now -> 403 "awaiting administrator approval"
curl -s -X POST http://localhost:8081/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"arun@gmail.com","password":"arun123"}'

# Duplicate email -> 409;  ADMIN -> 400;  VOLUNTEER -> 400
curl -s -o /dev/null -w "dup=%{http_code}\n" -X POST http://localhost:8081/api/auth/register \
  -H "Content-Type: application/json" -d '{"name":"X","email":"arun@gmail.com","password":"arun123","role":"ORGANIZER"}'
curl -s -o /dev/null -w "admin=%{http_code}\n" -X POST http://localhost:8081/api/auth/register \
  -H "Content-Type: application/json" -d '{"name":"X","email":"x@y.in","password":"xxxxxx","role":"ADMIN"}'
curl -s -o /dev/null -w "vol=%{http_code}\n" -X POST http://localhost:8081/api/auth/register \
  -H "Content-Type: application/json" -d '{"name":"X","email":"z@y.in","password":"xxxxxx","role":"VOLUNTEER"}'

# Approve as admin, then log in -> 200, role ORGANIZER
ATOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"admin@safeevent.in","password":"admin123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -s http://localhost:8081/api/admin/registrations -H "Authorization: Bearer $ATOKEN"
# take the id from that list:
curl -s -X PUT http://localhost:8081/api/admin/registrations/5/approve -H "Authorization: Bearer $ATOKEN"
curl -s -X POST http://localhost:8081/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"arun@gmail.com","password":"arun123"}'
```

**4. Privilege tests — the ones that matter**

```bash
# A non-admin hitting the approval API directly -> 403
VTOKEN=$(curl -s -X POST http://localhost:8081/api/auth/login -H "Content-Type: application/json" \
  -d '{"email":"volunteer@safeevent.in","password":"vol123"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -s -o /dev/null -w "vol->admin API = %{http_code} (want 403)\n" \
  http://localhost:8081/api/admin/registrations -H "Authorization: Bearer $VTOKEN"

# A volunteer creating an event -> 403
curl -s -o /dev/null -w "vol->create event = %{http_code} (want 403)\n" \
  -X POST http://localhost:8082/api/events -H "Authorization: Bearer $VTOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"X","type":"Cultural","date":"2026-01-01","venue":"V","city":"C"}'

# A pending account has no token at all, so there is nothing to replay.
```

**5. Staff rename (the bug)**

In Admin → Staff Details, add three staff: Ravi, Kumar, Arjun. Rename **Arjun →
Suresh**, then **refresh the page**, then confirm in MySQL:

```sql
SELECT id, staff_id, name FROM staff ORDER BY id;
-- Ravi and Kumar unchanged; only Arjun's row now reads Suresh
```

**6. Volunteer assignment (the bug)**

Organiser → Staff Allocation → Volunteer Assignment. Pick a volunteer, a
supervising staff member, a zone, Assign. The roster's Assignment column should
read **Assigned · reports to …**, and the Zone Mapping `Vol:` count should rise.
Refresh, then:

```sql
SELECT id, name, event_id, zone, assigned_staff_id FROM volunteers ORDER BY id;
```

**7. Frontend role routing**

Sign in as each of the four seeded accounts and confirm each lands on its own
dashboard with no dashboard picker anywhere.

---

## Known issue I did not touch

`AdminDocs` (Admin → Documentation) has the **same** defect the staff rename
had: its edit branch writes only to React state, keyed on the display id, with
no API call — so document edits will not survive a refresh. It was outside what
you asked me to change and everything else about that page works, so I left it
alone rather than widening the diff. `apiUpdateDocument` already exists in
`api.js` and the backend endpoint is live, so it is a small fix whenever you
want it.
