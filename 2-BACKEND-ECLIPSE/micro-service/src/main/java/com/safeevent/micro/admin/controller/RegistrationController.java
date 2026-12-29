package com.safeevent.micro.admin.controller;

import com.safeevent.micro.admin.dto.RegistrationDecisionRequest;
import com.safeevent.micro.admin.service.RegistrationService;
import com.safeevent.micro.user.dto.UserResponse;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Administrator review of self-registrations.
 *
 *   GET /api/admin/registrations?status=PENDING  -> apiGetRegistrations(status)
 *   GET /api/admin/registrations/pending-count   -> apiGetPendingCount()
 *   PUT /api/admin/registrations/{id}/approve    -> apiApproveRegistration(id)
 *   PUT /api/admin/registrations/{id}/reject     -> apiRejectRegistration(id)
 *
 * Every method is ADMIN-only, enforced server-side with @PreAuthorize. Hiding
 * the menu item in React is presentation, not security: an ORGANIZER or STAFF
 * token calling these URLs directly gets a 403 from Spring Security before any
 * controller code runs.
 */
@RestController
@RequestMapping("/api/admin/registrations")
@PreAuthorize("hasRole('ADMIN')")
public class RegistrationController {

    private final RegistrationService registrationService;

    public RegistrationController(RegistrationService registrationService) {
        this.registrationService = registrationService;
    }

    /** 200 OK / 401 / 403. Defaults to the PENDING queue. */
    @GetMapping
    public ResponseEntity<List<UserResponse>> listRegistrations(
            @RequestParam(required = false, defaultValue = "PENDING") String status) {
        return ResponseEntity.ok(registrationService.listRegistrations(status));
    }

    /** 200 OK with { "pending": n } / 401 / 403. */
    @GetMapping("/pending-count")
    public ResponseEntity<Map<String, Long>> pendingCount() {
        return ResponseEntity.ok(Map.of("pending", registrationService.countPending()));
    }

    /** 200 OK with the updated user / 400 for an admin account / 401 / 403 / 404. */
    @PutMapping("/{id}/approve")
    public ResponseEntity<UserResponse> approve(@PathVariable Long id) {
        return ResponseEntity.ok(registrationService.approve(id, currentAdminEmail()));
    }

    /** 200 OK with the updated user / 400 for an admin account / 401 / 403 / 404. */
    @PutMapping("/{id}/reject")
    public ResponseEntity<UserResponse> reject(
            @PathVariable Long id,
            @RequestBody(required = false) @Valid RegistrationDecisionRequest request) {
        String note = request == null ? null : request.getNote();
        return ResponseEntity.ok(registrationService.reject(id, currentAdminEmail(), note));
    }

    private String currentAdminEmail() {
        return SecurityContextHolder.getContext().getAuthentication().getName();
    }
}
