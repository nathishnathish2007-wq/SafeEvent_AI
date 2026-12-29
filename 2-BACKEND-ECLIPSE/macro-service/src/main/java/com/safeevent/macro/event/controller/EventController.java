package com.safeevent.macro.event.controller;

import com.safeevent.macro.event.dto.*;
import com.safeevent.macro.event.service.EventService;
import com.safeevent.macro.security.CurrentUser;
import com.safeevent.macro.security.SafeEventPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET    /api/events               -> apiGetEvents()
 *   GET    /api/events/{id}          -> apiGetEvent(id)
 *   POST   /api/events               -> apiCreateEvent(payload)
 *   PUT    /api/events/{id}          -> apiUpdateEvent(id, payload)
 *   PUT    /api/events/{id}/rename   -> apiRenameEvent(id, name)
 *   DELETE /api/events/{id}          -> apiDeleteEvent(id)
 *   POST   /api/events/{id}/predict  -> apiRunPrediction(id, payload)
 *   PUT    /api/events/{id}/start    -> apiStartEvent(id)
 *   PUT    /api/events/{id}/complete -> apiCompleteEvent(id, actualAttendance)
 */
@RestController
@RequestMapping("/api/events")
public class EventController {

    private final EventService eventService;
    private final CurrentUser currentUser;

    public EventController(EventService eventService, CurrentUser currentUser) {
        this.eventService = eventService;
        this.currentUser = currentUser;
    }

    /** Events list based on role. 200 OK / 401. */
    @GetMapping
    public ResponseEntity<List<EventResponse>> getAllEvents() {
        SafeEventPrincipal principal = currentUser.require();
        if ("ORGANIZER".equalsIgnoreCase(principal.role())) {
            return ResponseEntity.ok(eventService.getEventsByUser(principal.userId()));
        }
        return ResponseEntity.ok(eventService.getAllEvents());
    }

    /** One event. 200 OK / 401 / 404. */
    @GetMapping("/{id}")
    public ResponseEntity<EventResponse> getEventById(@PathVariable Long id) {
        return ResponseEntity.ok(eventService.getEventById(id));
    }

    /** Events created by the caller. 200 OK / 401. */
    @GetMapping("/mine")
    public ResponseEntity<List<EventResponse>> getMyEvents() {
        return ResponseEntity.ok(eventService.getEventsByUser(currentUser.userId()));
    }

    /**
     * Creates an event. Admin can allocate an organiser.
     * 201 Created / 400 / 401 / 403.
     */
    @PostMapping
    public ResponseEntity<EventResponse> createEvent(@Valid @RequestBody EventRequest request) {
        SafeEventPrincipal principal = currentUser.require();
        Long ownerId = principal.userId();
        if ("ADMIN".equalsIgnoreCase(principal.role()) && request.getAllocatedOrganizerId() != null) {
            ownerId = request.getAllocatedOrganizerId();
        }
        EventResponse created = eventService.createEvent(request, ownerId, principal.name());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /** Partial update. 200 OK / 400 / 401 / 403 / 404. */
    @PutMapping("/{id}")
    public ResponseEntity<EventResponse> updateEvent(@PathVariable Long id,
                                                     @Valid @RequestBody EventUpdateRequest request) {
        return ResponseEntity.ok(eventService.updateEvent(id, request));
    }

    /** Rename only. 200 OK / 400 / 401 / 403 / 404. */
    @PutMapping("/{id}/rename")
    public ResponseEntity<EventResponse> renameEvent(@PathVariable Long id,
                                                     @Valid @RequestBody EventRenameRequest request) {
        return ResponseEntity.ok(eventService.renameEvent(id, request.getName()));
    }

    /**
     * Deletes an event and everything hanging off it. Restricted to ADMIN and
     * ORGANIZER with @PreAuthorize rather than a URL rule, so the restriction
     * is visible right next to the destructive operation.
     * 204 No Content / 401 / 403 / 404.
     */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteEvent(@PathVariable Long id) {
        eventService.deleteEvent(id);
        return ResponseEntity.noContent().build();
    }

    /** Runs the attendance model and stores the result. 200 OK / 400 / 401 / 403 / 404 / 503. */
    @PostMapping("/{id}/predict")
    public ResponseEntity<AIPredictionResponse> runAIPrediction(@PathVariable Long id,
                                                                @RequestBody(required = false) AIPredictionRequest request) {
        return ResponseEntity.ok(eventService.runAIPrediction(id, request));
    }

    /**
     * Planning -> Active. Commits the staffing plan: unposted staff and
     * volunteers are distributed across the event's zones by capacity and risk.
     *
     * Restricted to ADMIN and ORGANIZER for the same reason as delete — going
     * live is an operational decision, not something a volunteer can trigger.
     * 200 OK / 400 (not in Planning) / 401 / 403 / 404.
     */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @PutMapping("/{id}/start")
    public ResponseEntity<EventResponse> startEvent(@PathVariable Long id) {
        return ResponseEntity.ok(eventService.startEvent(id));
    }

    /**
     * Active -> Completed. Records the attendance that actually turned up and
     * the resources genuinely deployed.
     * 200 OK / 400 (not Active, or bad attendance) / 401 / 403 / 404.
     */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @PutMapping("/{id}/complete")
    public ResponseEntity<EventResponse> completeEvent(@PathVariable Long id,
                                                       @Valid @RequestBody EventCompleteRequest request) {
        return ResponseEntity.ok(eventService.completeEvent(id, request.getActualAttendance()));
    }

    /** Same payload as GET /{id}; kept because the original backend exposed it. */
    @GetMapping("/{id}/dashboard")
    public ResponseEntity<EventResponse> getEventDashboard(@PathVariable Long id) {
        return ResponseEntity.ok(eventService.getEventById(id));
    }
}
