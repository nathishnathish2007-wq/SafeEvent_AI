package com.safeevent.macro.zone.controller;

import com.safeevent.macro.zone.dto.ZoneRequest;
import com.safeevent.macro.zone.dto.ZoneResponse;
import com.safeevent.macro.zone.dto.ZoneUpdateRequest;
import com.safeevent.macro.zone.service.ZoneService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET  /api/events/{eventId}/zones -> apiGetZones(eventId)
 *   POST /api/events/{eventId}/zones -> apiCreateZone(eventId, payload)
 */
@RestController
@RequestMapping("/api/events/{eventId}/zones")
public class ZoneController {

    private final ZoneService zoneService;

    public ZoneController(ZoneService zoneService) {
        this.zoneService = zoneService;
    }

    /** All zones for an event. 200 OK / 401 / 404. */
    @GetMapping
    public ResponseEntity<List<ZoneResponse>> getZonesByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(zoneService.getZonesByEventId(eventId));
    }

    /** One zone. 200 OK / 401 / 404. */
    @GetMapping("/{id}")
    public ResponseEntity<ZoneResponse> getZoneById(@PathVariable Long eventId, @PathVariable Long id) {
        return ResponseEntity.ok(zoneService.getZoneById(id));
    }

    /** 201 Created / 400 / 401 / 403 / 404 / 409 if the zone label is taken. */
    @PostMapping
    public ResponseEntity<ZoneResponse> createZone(@PathVariable Long eventId,
                                                    @Valid @RequestBody ZoneRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(zoneService.createZone(eventId, request));
    }

    /** Partial update, including live occupancy. 200 OK / 400 / 401 / 403 / 404. */
    @PutMapping("/{id}")
    public ResponseEntity<ZoneResponse> updateZone(@PathVariable Long eventId,
                                                    @PathVariable Long id,
                                                    @Valid @RequestBody ZoneUpdateRequest request) {
        return ResponseEntity.ok(zoneService.updateZone(id, request));
    }

    /** 204 No Content / 401 / 403 / 404. */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteZone(@PathVariable Long eventId, @PathVariable Long id) {
        zoneService.deleteZone(id);
        return ResponseEntity.noContent().build();
    }
}
