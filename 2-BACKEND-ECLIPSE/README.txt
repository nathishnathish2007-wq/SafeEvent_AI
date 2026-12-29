╔═══════════════════════════════════════════════════════════════════════════╗
║   SafeEvent AI — Backend (two independent Spring Boot services)           ║
╚═══════════════════════════════════════════════════════════════════════════╝

WHAT CHANGED
────────────
The backend used to be one Spring Boot application on port 8080. It is now two
independently buildable, independently runnable services:

    2-BACKEND-ECLIPSE/
      ├── micro-service/    port 8081   identity: login, register, JWT, users
      └── macro-service/    port 8082   events, zones, volunteers, staff,
                                        documents, issues, acknowledgements,
                                        emergency, reports, AI prediction

Both connect to the SAME existing MySQL database (safeevent_db). The split is
by table ownership, not by physical schema:

    micro-service OWNS  →  users
    macro-service OWNS  →  events, zones, volunteers, staff, documents,
                           acknowledgements, issues, emergency_scenarios,
                           emergency_services

macro-service reads the `users` table in exactly one place — a read-only,
@Immutable projection (com.safeevent.macro.userref.UserRef) used solely to show
who created an event or reported an issue. It never writes to it.

HOW THE TWO SERVICES TRUST EACH OTHER
─────────────────────────────────────
    Frontend  ──login──▶  micro-service :8081  ──issues JWT──▶  Frontend
    Frontend  ──JWT────▶  macro-service :8082  ──verifies signature locally

They share one symmetric secret (app.jwt.secret). micro-service signs;
macro-service verifies and reads the userId / role / name claims straight out of
the token. There is NO network call between the services at runtime, no service
registry, no gateway.

⚠  app.jwt.secret MUST be byte-for-byte identical in both
   application.properties files. If they differ, login succeeds on 8081 and
   every macro-service call returns 401.

SETUP — RUN THE DATABASE SCRIPT FIRST
─────────────────────────────────────
In MySQL Workbench, execute in this order:

    1-DATABASE-SQL/schema.sql      creates safeevent_db and all tables
    1-DATABASE-SQL/data.sql        seeds the demo users, events and rosters

Neither service auto-runs data.sql any more (spring.sql.init.mode=never).
With two services live, both would race to seed, and macro-service's rows
reference users.id — it would insert events before micro-service had created
the users they point at.

Then set YOUR MySQL password in BOTH files:

    micro-service/src/main/resources/application.properties
    macro-service/src/main/resources/application.properties

IMPORT INTO ECLIPSE
───────────────────
File → Import → Maven → Existing Maven Projects
Browse to THIS folder (2-BACKEND-ECLIPSE).
Eclipse will detect BOTH pom.xml files — tick both and click Finish.

RUN
───
Start micro-service first (so a token can be obtained), then macro-service.

  Eclipse:
    micro-service → src/main/java → com.safeevent.micro.MicroServiceApplication
                  → right-click → Run As → Spring Boot App
    macro-service → src/main/java → com.safeevent.macro.MacroServiceApplication
                  → right-click → Run As → Spring Boot App

  Command line:
    cd micro-service && mvn clean spring-boot:run
    cd macro-service && mvn clean spring-boot:run     (in a second terminal)

  Build only:
    cd micro-service && mvn clean package
    cd macro-service && mvn clean package

PORTS
─────
    Frontend (Vite)   5173
    micro-service     8081
    macro-service     8082
    MySQL             3306

Both services allow CORS from http://localhost:5173 and http://localhost:3000.

FRONTEND
────────
3-FRONTEND-VSCODE 2/src/app/api.js now has two base URLs instead of one:

    const AUTH_BASE = "http://localhost:8081/api";   // micro-service
    const CORE_BASE = "http://localhost:8082/api";   // macro-service

That file is the only frontend change. No component and no UI was touched.

DEMO LOGINS
───────────
    admin@safeevent.in      / admin123     ADMIN
    organizer@safeevent.in  / org123       ORGANIZER
    volunteer@safeevent.in  / vol123       VOLUNTEER
    staff@safeevent.in      / staff123     STAFF

If a login fails with "Invalid email or password", re-run
1-DATABASE-SQL/fix_passwords.sql to reset the BCrypt hashes.

TROUBLESHOOTING
───────────────
  401 on every macro-service call
      The two app.jwt.secret values differ. Make them identical and restart.

  403 on a write
      Role restriction. Creating events, zones, volunteers, staff and documents
      requires ADMIN or ORGANIZER. Reads, issues and acknowledgements are open
      to all four roles.

  "Port 8081 already in use"
      The old single-service backend may still be running on 8080, or a previous
      run did not shut down. Stop it, or change server.port.

  Access denied for user 'root'
      Set your real MySQL password in BOTH application.properties files.
