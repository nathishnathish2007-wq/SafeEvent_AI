

CREATE DATABASE IF NOT EXISTS safeevent_db;
USE safeevent_db;

CREATE TABLE IF NOT EXISTS users (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    role ENUM('ADMIN', 'ORGANIZER', 'VOLUNTEER', 'STAFF') NOT NULL,
    phone VARCHAR(50),
    status VARCHAR(50) DEFAULT 'Active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS events (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_id VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    type VARCHAR(100),
    city VARCHAR(100),
    state VARCHAR(100),
    date DATE,
    venue VARCHAR(255),
    address VARCHAR(500),
    country VARCHAR(100),
    capacity INT,
    zones_count INT,
    entry_gates INT,
    exit_gates INT,
    lat DOUBLE,
    lng DOUBLE,
    dims VARCHAR(100),
    status VARCHAR(50) DEFAULT 'Planning',
    attendance_predicted INT DEFAULT 0,
    crowd_density VARCHAR(50) DEFAULT 'Unknown',
    confidence INT DEFAULT 0,
    staff_required INT DEFAULT 0,
    volunteers_required INT DEFAULT 0,
    attendance_actual INT,
    staff_used INT,
    volunteers_used INT,
    volunteers_present INT DEFAULT 0,
    description TEXT,
    organizer_details VARCHAR(500),
    emergency_contact VARCHAR(100),
    medical_availability VARCHAR(50),
    security_availability VARCHAR(50),
    start_time VARCHAR(10),
    end_time VARCHAR(10),
    day_type VARCHAR(50),
    created_by BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS zones (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    zone_id VARCHAR(50),
    name VARCHAR(100),
    capacity INT,
    current_people INT DEFAULT 0,
    risk_level VARCHAR(20) DEFAULT 'LOW',
    event_id BIGINT,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS volunteers (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    volunteer_id VARCHAR(50) NOT NULL,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    role VARCHAR(100),
    zone VARCHAR(100),
    shift VARCHAR(100),
    attendance VARCHAR(20),
    status VARCHAR(50) DEFAULT 'Active',
    event_id BIGINT,
    user_id BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    UNIQUE (event_id, volunteer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS staff (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    staff_id VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255),
    phone VARCHAR(50),
    department VARCHAR(100),
    role VARCHAR(100),
    zone VARCHAR(100),
    status VARCHAR(50) DEFAULT 'On Duty',
    event_id BIGINT,
    user_id BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS documents (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    doc_id VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(100),
    version VARCHAR(20) DEFAULT '1.0',
    upload_date DATE,
    status VARCHAR(50) DEFAULT 'Draft',
    description TEXT,
    event_id BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS acknowledgements (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ack_id VARCHAR(50) NOT NULL UNIQUE,
    type VARCHAR(100),
    message TEXT,
    sender VARCHAR(100),
    time VARCHAR(20),
    status VARCHAR(50) DEFAULT 'Pending',
    event_id BIGINT,
    user_id BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS issues (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    issue_id VARCHAR(50) NOT NULL UNIQUE,
    type VARCHAR(100),
    priority VARCHAR(20),
    title VARCHAR(255) NOT NULL,
    zone VARCHAR(100),
    description TEXT,
    status VARCHAR(50) DEFAULT 'Submitted',
    reporter_id BIGINT,
    event_id BIGINT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS emergency_scenarios (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    scenario_id VARCHAR(50),
    label VARCHAR(100),
    color VARCHAR(20),
    risk_level VARCHAR(20),
    instructions TEXT,
    safe_routes VARCHAR(500),
    gates VARCHAR(500),
    event_id BIGINT,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS emergency_services (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    label VARCHAR(100),
    phone_number VARCHAR(20),
    color VARCHAR(20),
    event_id BIGINT,
    FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
