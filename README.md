# SafeEvent AI – Intelligent Event Management System

SafeEvent AI is an intelligent event management platform designed to help organizers plan, manage, monitor, and coordinate events efficiently. It combines a React frontend, Java Spring Boot backend services, a MySQL database, and a Python-based AI prediction service.

The system supports user authentication, event management, zone allocation, staff and volunteer management, document management, issue tracking, emergency management, acknowledgements, and reporting.

---

## 1. Project Structure

```text
SafeEvent_AI/
│
├── 1-DATABASE-SQL/
│   ├── schema.sql
│   ├── migration_v2_account_approval.sql
│   ├── migration_v5_staff_expansion.sql
│   ├── migration_volunteers_unique.sql
│   └── README.txt
│
├── 2-BACKEND-ECLIPSE/
│   ├── micro-service/
│   │   ├── pom.xml
│   │   └── src/
│   │       └── main/
│   │           ├── java/
│   │           └── resources/
│   │               └── application.properties
│   │
│   └── macro-service/
│       ├── pom.xml
│       └── src/
│           └── main/
│               ├── java/
│               └── resources/
│                   └── application.properties
│
├── 3-FRONTEND-VSCODE 2/
│   ├── package.json
│   ├── package-lock.json
│   ├── .env.example
│   ├── index.html
│   └── src/
│       ├── app/
│       ├── main.jsx
│       └── styles/
│
├── 4-AI-SERVICE/
│   ├── app.py
│   ├── model.pkl
│   ├── requirements.txt
│   ├── .python-version
│   ├── generate_dataset.py
│   ├── train_model.py
│   └── social_hype_dataset.csv
│
├── SafeEvent-AI.postman_collection.json
├── SafeEvent-Two-Service-Implementation.md
├── SafeEvent-v2-Changes.md
├── generate_staff.py
├── .gitignore
└── README.md
```

---

## 2. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, JavaScript, Vite |
| Backend | Java 21, Spring Boot |
| Backend architecture | Two independent Spring Boot services |
| Security | Spring Security, JWT |
| ORM | Spring Data JPA, Hibernate |
| Database | MySQL 8.x |
| AI service | Python, Flask |
| AI model | Scikit-learn model |
| API communication | REST APIs |
| Frontend development | Visual Studio Code |
| Backend development | Eclipse / Maven |
| API testing | Postman |

---

## 3. Backend Architecture

The backend is divided into two independent Spring Boot services.

### A. Micro Service – Authentication and User Management

**Default port:** `8081`

Main responsibilities:

- User registration
- User login and authentication
- JWT token generation
- User management
- User profile management
- Account approval and registration decisions
- Role-based access control

### B. Macro Service – Core Event Management

**Default port:** `8082`

Main responsibilities:

- Event management
- Zone management
- Staff management
- Volunteer management
- Document management
- Issue tracking
- Acknowledgement management
- Emergency scenario and emergency service management
- Dashboard and reporting
- AI prediction integration

### Backend Communication

Both services connect to the same MySQL database, with separate ownership of their respective tables.

The micro service generates JWT tokens. The macro service validates those tokens using the same shared JWT secret.

---

## 4. Prerequisites

Install the following software before running the project.

| Software | Requirement |
|---|---|
| Java JDK | Java 21 |
| Maven | Maven 3.x |
| MySQL | MySQL 8.x |
| Node.js | Node.js 18 or later |
| npm | Included with Node.js |
| Python | Version compatible with `4-AI-SERVICE/.python-version` |
| Eclipse IDE | For Java backend development |
| Visual Studio Code | For frontend and Python development |
| Postman | For API testing |

Verify installations:

```bash
java -version
mvn -version
node -version
npm -version
python --version
```

---

## 5. Database Setup

### Step 1: Start MySQL

Start your local MySQL server.

You can use MySQL Workbench or MySQL CLI.

### Step 2: Create the database

Open:

```text
1-DATABASE-SQL/schema.sql
```

Execute the SQL script in MySQL Workbench or MySQL CLI.

This initializes the database schema.

### Step 3: Apply additional migrations

Review the migration scripts in `1-DATABASE-SQL/` and apply the migrations required by your database version.

Available migration files:

- `migration_v2_account_approval.sql`
- `migration_v5_staff_expansion.sql`
- `migration_volunteers_unique.sql`

Do not execute an already-applied migration again unless it is designed to be safely repeatable.

### Step 4: Database configuration

Both backend services must use the same database connection details.

The database configuration is supplied through environment variables rather than storing database passwords in source code.

Required variables:

```env
SPRING_DATASOURCE_URL=jdbc:mysql://localhost:3306/safeevent_db
SPRING_DATASOURCE_USERNAME=YOUR_MYSQL_USERNAME
SPRING_DATASOURCE_PASSWORD=YOUR_MYSQL_PASSWORD
```

Use your actual database name and credentials.

---

## 6. Backend Setup

Open the backend folder:

```text
2-BACKEND-ECLIPSE/
```

It contains two separate Maven projects.

### A. Configure environment variables

Before starting either service, configure:

```env
SPRING_DATASOURCE_URL=jdbc:mysql://localhost:3306/safeevent_db
SPRING_DATASOURCE_USERNAME=YOUR_MYSQL_USERNAME
SPRING_DATASOURCE_PASSWORD=YOUR_MYSQL_PASSWORD
APP_JWT_SECRET=YOUR_STRONG_SHARED_JWT_SECRET
APP_CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

Important:

- Use a strong, private JWT secret.
- The JWT secret must be exactly the same in both backend services.
- Never commit real passwords or secrets to GitHub.
- Configure these variables separately in the deployment environment when hosting.

### B. Start the Micro Service

Open a terminal in:

```text
2-BACKEND-ECLIPSE/micro-service/
```

Run:

```bash
mvn clean package -DskipTests
```

Then start the application:

```bash
mvn spring-boot:run
```

Default address:

```text
http://localhost:8081
```

### C. Start the Macro Service

Open another terminal in:

```text
2-BACKEND-ECLIPSE/macro-service/
```

Run:

```bash
mvn clean package -DskipTests
```

Then start the application:

```bash
mvn spring-boot:run
```

Default address:

```text
http://localhost:8082
```

### D. AI service connection

The macro service communicates with the Python AI service using:

```env
APP_AI_BASE_URL=http://localhost:5000
```

The default local AI service address is:

```text
http://localhost:5000
```

---

## 7. Frontend Setup

Open the frontend folder:

```text
3-FRONTEND-VSCODE 2/
```

### Step 1: Install dependencies

```bash
npm install
```

### Step 2: Configure environment variables

Create a `.env` file inside the frontend folder.

Use the following configuration for local development:

```env
VITE_AUTH_API_URL=http://localhost:8081
VITE_CORE_API_URL=http://localhost:8082
```

The frontend uses these variables to communicate with the two backend services.

### Step 3: Start the frontend

```bash
npm run dev
```

Default frontend address:

```text
http://localhost:5173
```

Open this address in your browser.

### Step 4: Production build

To create a production build:

```bash
npm run build
```

The generated production files will be available in the `dist/` folder.

---

## 8. AI Service Setup

Open:

```text
4-AI-SERVICE/
```

The AI service is implemented using Python and Flask.

It loads the trained machine learning model from `model.pkl`.

### Step 1: Create a virtual environment

```bash
python -m venv .venv
```

### Step 2: Activate the virtual environment

**Windows PowerShell:**

```powershell
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, you can use:

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

**Linux / macOS:**

```bash
source .venv/bin/activate
```

### Step 3: Install dependencies

```bash
python -m pip install -r requirements.txt
```

### Step 4: Start the AI service

```bash
python app.py
```

Default address:

```text
http://localhost:5000
```

### Available AI endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/health` | Checks AI service availability and model loading |
| POST | `/predict` | Generates an event attendance and resource prediction |

The macro service uses the AI service to request predictions.

---

## 9. Running the Complete Application

For local development, start the services in this order:

| Order | Component | Port |
|---|---|---|
| 1 | MySQL database | 3306 |
| 2 | Micro Service | 8081 |
| 3 | Macro Service | 8082 |
| 4 | Python AI Service | 5000 |
| 5 | React Frontend | 5173 |

Keep each backend and AI service running in its own terminal.

Once all services are running, open:

```text
http://localhost:5173
```

The frontend communicates with the backend services, and the macro service communicates with the AI service.

---

## 10. API Testing with Postman

The project includes:

```text
SafeEvent-AI.postman_collection.json
```

Import this collection into Postman.

### Testing procedure

1. Start MySQL and all required backend services.
2. Open the imported Postman collection.
3. Configure the collection variables:
   - `authUrl`
   - `coreUrl`
   - `email`
   - `password`
4. Use an approved account that exists in your database.
5. Execute the Login request.
6. The collection stores the returned JWT token for subsequent authenticated requests.
7. Test the remaining API endpoints.

Default local service URLs:

```text
Auth URL: http://localhost:8081
Core URL: http://localhost:8082
```

Do not publish real account passwords or tokens in the collection.

---

## 11. Environment Variables Reference

| Variable | Used by | Purpose |
|---|---|---|
| `SPRING_DATASOURCE_URL` | Both Java services | MySQL JDBC connection URL |
| `SPRING_DATASOURCE_USERNAME` | Both Java services | Database username |
| `SPRING_DATASOURCE_PASSWORD` | Both Java services | Database password |
| `APP_JWT_SECRET` | Both Java services | Shared JWT signing and validation secret |
| `APP_CORS_ALLOWED_ORIGINS` | Both Java services | Allowed frontend origins |
| `APP_AI_BASE_URL` | Macro service | Python AI service URL |
| `VITE_AUTH_API_URL` | Frontend | Micro service URL |
| `VITE_CORE_API_URL` | Frontend | Macro service URL |

All production values must be configured securely in the respective hosting platform's environment-variable settings.

---

## 12. Deployment Notes

The project contains four application components:

1. React frontend
2. Java micro service
3. Java macro service
4. Python AI service

The MySQL database is a separate infrastructure component.

The intended deployment architecture is to host the application components on Vercel and use an external managed MySQL database.

Before production deployment, verify runtime and build compatibility for each service. Spring Boot applications require a suitable Java runtime, and the Python AI service must support its machine learning dependencies and model loading within the selected hosting environment.

Production configuration must include:

- Production database connection details
- Strong shared JWT secret
- Production frontend URL in CORS settings
- Production micro-service URL in frontend configuration
- Production macro-service URL in frontend configuration
- Production AI service URL in macro-service configuration
- Secure environment variables
- HTTPS for public application endpoints

Do not use localhost URLs for communication between separately deployed production services.

---

## 13. Security Guidelines

- Never upload `.env` files containing actual credentials.
- Never commit database passwords, JWT secrets, API keys, or private keys.
- Use environment variables for sensitive configuration.
- Use strong passwords for database and application accounts.
- Rotate any credentials that were previously exposed.
- Do not publish real user credentials or authentication tokens.
- Use HTTPS for production communication.
- Restrict database access to trusted application services.
- Review database schema-update behaviour before production deployment.
- Do not use development credentials in production.

---

## 14. Build and Verification Commands

### Frontend

```bash
npm install
npm run build
```

### Micro Service

```bash
mvn clean package -DskipTests
```

### Macro Service

```bash
mvn clean package -DskipTests
```

### AI Service

```bash
python -m pip install -r requirements.txt
python app.py
```

These commands help install dependencies, compile the backend projects, build the frontend, and start the AI service.

---

## 15. Project Summary

SafeEvent AI brings together event management and AI-based prediction through a modular application architecture.

**Frontend:** React and Vite

**Backend:** Two independent Java Spring Boot services

**Database:** MySQL

**AI:** Python Flask and a trained machine learning model

**Authentication:** JWT-based authentication

**API communication:** REST APIs

The modular structure allows each application component to be developed, tested, configured, and deployed independently.