package com.safeevent.macro.staff.controller;

import com.safeevent.macro.staff.dto.StaffRequest;
import com.safeevent.macro.staff.dto.StaffResponse;
import com.safeevent.macro.staff.dto.StaffUpdateRequest;
import com.safeevent.macro.staff.service.StaffService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET    /api/events/{eventId}/staff -> apiGetStaff(eventId)
 *   POST   /api/events/{eventId}/staff -> apiCreateStaff(eventId, payload)
 *   PUT    /api/staff/{id}             -> apiUpdateStaff(id, payload)
 *   DELETE /api/staff/{id}             -> apiDeleteStaff(id)
 */
@RestController
public class StaffController {

    private final StaffService staffService;
    private final com.safeevent.macro.security.CurrentUser currentUser;

    public StaffController(StaffService staffService, com.safeevent.macro.security.CurrentUser currentUser) {
        this.staffService = staffService;
        this.currentUser = currentUser;
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/api/events/{eventId}/staff")
    public ResponseEntity<List<StaffResponse>> getStaffByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(staffService.getStaffByEventId(eventId));
    }

    /** 200 OK / 401 / 403. */
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/api/staff")
    public ResponseEntity<org.springframework.data.domain.Page<StaffResponse>> getAllStaff(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String search) {
        return ResponseEntity.ok(staffService.getAllStaff(
                org.springframework.data.domain.PageRequest.of(page, size), search));
    }

    /** 200 OK / 401 / 404 for current logged in staff */
    @GetMapping("/api/staff/me")
    public ResponseEntity<StaffResponse> getMyProfile() {
        return ResponseEntity.ok(staffService.getStaffByEmail(currentUser.email()));
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/api/staff/{id}")
    public ResponseEntity<StaffResponse> getStaffById(@PathVariable Long id) {
        return ResponseEntity.ok(staffService.getStaffById(id));
    }

    /** 201 Created / 400 / 401 / 403 / 404. */
    @PostMapping("/api/events/{eventId}/staff")
    public ResponseEntity<StaffResponse> createStaff(@PathVariable Long eventId,
                                                      @Valid @RequestBody StaffRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(staffService.createStaff(eventId, request));
    }

    /** Partial update, e.g. { "status": "Absent" }. 200 OK / 400 / 401 / 403 / 404. */
    @PutMapping("/api/staff/{id}")
    public ResponseEntity<StaffResponse> updateStaff(@PathVariable Long id,
                                                      @Valid @RequestBody StaffUpdateRequest request) {
        return ResponseEntity.ok(staffService.updateStaff(id, request));
    }

    /** 204 No Content / 401 / 403 / 404. */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @DeleteMapping("/api/staff/{id}")
    public ResponseEntity<Void> deleteStaff(@PathVariable Long id) {
        staffService.deleteStaff(id);
        return ResponseEntity.noContent().build();
    }
}
