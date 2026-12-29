package com.safeevent.macro.emergency.controller;

import com.safeevent.macro.emergency.dto.EmergencyScenarioResponse;
import com.safeevent.macro.emergency.dto.EmergencyServiceResponse;
import com.safeevent.macro.emergency.service.EmergencyManagementService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET /api/events/{eventId}/emergency/scenarios -> apiGetEmergencyScenarios(eventId)
 *   GET /api/events/{eventId}/emergency/services  -> apiGetEmergencyServices(eventId)
 *
 * Read-only by design: evacuation instructions and emergency numbers are
 * reference data seeded per event, not something edited from the console
 * mid-incident.
 */
@RestController
@RequestMapping("/api/events/{eventId}/emergency")
public class EmergencyController {

    private final EmergencyManagementService emergencyManagementService;

    public EmergencyController(EmergencyManagementService emergencyManagementService) {
        this.emergencyManagementService = emergencyManagementService;
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/scenarios")
    public ResponseEntity<List<EmergencyScenarioResponse>> getScenarios(@PathVariable Long eventId) {
        return ResponseEntity.ok(emergencyManagementService.getScenariosByEventId(eventId));
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/services")
    public ResponseEntity<List<EmergencyServiceResponse>> getServices(@PathVariable Long eventId) {
        return ResponseEntity.ok(emergencyManagementService.getServicesByEventId(eventId));
    }
}
