package com.safeevent.macro;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * SafeEvent AI - MACRO SERVICE.
 *
 * Responsibility: everything the platform actually does with an event.
 *   - events and AI attendance prediction
 *   - zones and crowd risk
 *   - volunteers and staff
 *   - documents, issues, acknowledgements
 *   - emergency scenarios and emergency services
 *   - dashboard statistics, chart data and success metrics
 *
 * It authenticates callers by VERIFYING the JWT that micro-service (port 8081)
 * issued, using the same shared secret. It never validates a password, never
 * issues a token, and never calls micro-service over the network.
 *
 * Run with:  mvn spring-boot:run     (from 2-BACKEND-ECLIPSE/macro-service)
 * Or in Eclipse: right-click this class -> Run As -> Spring Boot App
 */
@SpringBootApplication
public class MacroServiceApplication {

    public static void main(String[] args) {
        SpringApplication.run(MacroServiceApplication.class, args);
    }
}
