package com.safeevent.macro.issue.controller;

import com.safeevent.macro.issue.dto.IssueRequest;
import com.safeevent.macro.issue.dto.IssueResponse;
import com.safeevent.macro.issue.dto.IssueUpdateRequest;
import com.safeevent.macro.issue.service.IssueService;
import com.safeevent.macro.security.CurrentUser;
import com.safeevent.macro.security.SafeEventPrincipal;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET  /api/events/{eventId}/issues -> apiGetIssues(eventId)
 *   POST /api/events/{eventId}/issues -> apiCreateIssue(eventId, payload)
 *   PUT  /api/issues/{id}             -> apiUpdateIssue(id, payload)
 *
 * Volunteers and staff can file and update issues - reporting a hazard from the
 * field is the point of the feature - so these routes are open to all four
 * roles in SecurityConfig.
 */
@RestController
@RequestMapping("/api")
public class IssueController {

    private final IssueService issueService;
    private final CurrentUser currentUser;

    public IssueController(IssueService issueService, CurrentUser currentUser) {
        this.issueService = issueService;
        this.currentUser = currentUser;
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/events/{eventId}/issues")
    public ResponseEntity<List<IssueResponse>> getIssuesByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(issueService.getIssuesByEventId(eventId));
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/issues/{id}")
    public ResponseEntity<IssueResponse> getIssueById(@PathVariable Long id) {
        return ResponseEntity.ok(issueService.getIssueById(id));
    }

    /** 201 Created / 400 / 401 / 404. */
    @PostMapping("/events/{eventId}/issues")
    public ResponseEntity<IssueResponse> createIssue(@PathVariable Long eventId,
                                                      @Valid @RequestBody IssueRequest request) {
        SafeEventPrincipal principal = currentUser.require();
        IssueResponse created = issueService.createIssue(
                eventId, request, principal.userId(), principal.name());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    /** 200 OK / 400 / 401 / 404. */
    @PutMapping("/issues/{id}")
    public ResponseEntity<IssueResponse> updateIssue(@PathVariable Long id,
                                                      @Valid @RequestBody IssueUpdateRequest request) {
        return ResponseEntity.ok(issueService.updateIssue(id, request));
    }
}
