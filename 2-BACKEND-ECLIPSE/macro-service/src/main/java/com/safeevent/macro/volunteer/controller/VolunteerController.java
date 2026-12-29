package com.safeevent.macro.volunteer.controller;

import com.safeevent.macro.volunteer.dto.VolunteerAssignmentRequest;
import com.safeevent.macro.volunteer.dto.VolunteerRequest;
import com.safeevent.macro.volunteer.dto.VolunteerResponse;
import com.safeevent.macro.volunteer.dto.VolunteerUpdateRequest;
import com.safeevent.macro.volunteer.service.VolunteerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET    /api/events/{eventId}/volunteers -> apiGetVolunteers(eventId)
 *   POST   /api/events/{eventId}/volunteers -> apiCreateVolunteer(eventId, payload)
 *   PUT    /api/volunteers/{id}             -> apiUpdateVolunteer(id, payload)
 *   PUT    /api/volunteers/{id}/assign      -> apiAssignVolunteer(id, payload)
 *   DELETE /api/volunteers/{id}             -> apiDeleteVolunteer(id)
 *
 * Two base paths, hence the explicit @GetMapping/@PutMapping paths rather than
 * a single class-level @RequestMapping.
 */
@RestController
public class VolunteerController {

    private final VolunteerService volunteerService;

    public VolunteerController(VolunteerService volunteerService) {
        this.volunteerService = volunteerService;
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/api/events/{eventId}/volunteers")
    public ResponseEntity<List<VolunteerResponse>> getVolunteersByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(volunteerService.getVolunteersByEventId(eventId));
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/api/volunteers/{id}")
    public ResponseEntity<VolunteerResponse> getVolunteerById(@PathVariable Long id) {
        return ResponseEntity.ok(volunteerService.getVolunteerById(id));
    }

    /** 201 Created / 400 / 401 / 403 / 404. */
    @PostMapping("/api/events/{eventId}/volunteers")
    public ResponseEntity<VolunteerResponse> createVolunteer(@PathVariable Long eventId,
                                                             @Valid @RequestBody VolunteerRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(volunteerService.createVolunteer(eventId, request));
    }

    @PostMapping("/api/volunteers/join")
    public ResponseEntity<VolunteerResponse> joinEvent(@Valid @RequestBody com.safeevent.macro.volunteer.dto.VolunteerJoinRequest request) {
        return ResponseEntity.ok(volunteerService.joinEvent(request.getEventId()));
    }

    @GetMapping("/api/volunteers/me")
    public ResponseEntity<VolunteerResponse> getMyVolunteer(
            @RequestHeader(value = "X-Volunteer-Session", required = false) String sessionDeviceId) {
        if (sessionDeviceId == null || sessionDeviceId.isBlank()) {
            throw new com.safeevent.macro.exception.UnauthorizedException("Missing session token");
        }
        return ResponseEntity.ok(volunteerService.getMyVolunteer(sessionDeviceId));
    }

    /** Partial update, e.g. { "status": "Absent" }. 200 OK / 400 / 401 / 403 / 404. */
    @PutMapping("/api/volunteers/{id}")
    public ResponseEntity<VolunteerResponse> updateVolunteer(@PathVariable Long id,
                                                              @Valid @RequestBody VolunteerUpdateRequest request) {
        return ResponseEntity.ok(volunteerService.updateVolunteer(id, request));
    }

    /**
     * Assigns the volunteer to a zone, and optionally to an event, a
     * supervising staff member and a shift. Persists to volunteers.event_id,
     * .zone, .assigned_staff_id and .shift.
     * 200 OK / 400 / 401 / 403 / 404.
     */
    @PutMapping("/api/volunteers/{id}/assign")
    public ResponseEntity<VolunteerResponse> assignVolunteer(@PathVariable Long id,
                                                              @Valid @RequestBody VolunteerAssignmentRequest request) {
        return ResponseEntity.ok(volunteerService.assignVolunteer(id, request));
    }

    /** 204 No Content / 401 / 403 / 404. */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @DeleteMapping("/api/volunteers/{id}")
    public ResponseEntity<Void> deleteVolunteer(@PathVariable Long id) {
        volunteerService.deleteVolunteer(id);
        return ResponseEntity.noContent().build();
    }
}
