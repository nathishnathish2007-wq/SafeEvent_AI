package com.safeevent.micro;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * SafeEvent AI - MICRO SERVICE.
 *
 * Responsibility: user identity only.
 *   - registration and login
 *   - BCrypt password hashing
 *   - JWT issuing (this is the ONLY service that signs tokens)
 *   - the authenticated user's own profile (/api/users/me)
 *   - the admin user directory (/api/users)
 *
 * It owns exactly one table: `users`. Everything about events, zones,
 * volunteers, staff, documents, issues, acknowledgements, emergencies and
 * reporting lives in macro-service on port 8082.
 *
 * Run with:  mvn spring-boot:run     (from 2-BACKEND-ECLIPSE/micro-service)
 * Or in Eclipse: right-click this class -> Run As -> Spring Boot App
 */
@SpringBootApplication
public class MicroServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(MicroServiceApplication.class, args);
    }
}
