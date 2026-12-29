package com.safeevent.macro.acknowledgement.controller;

import com.safeevent.macro.acknowledgement.dto.AcknowledgementRequest;
import com.safeevent.macro.acknowledgement.dto.AcknowledgementResponse;
import com.safeevent.macro.acknowledgement.service.AcknowledgementService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET  /api/events/{eventId}/acknowledgements -> apiGetAcknowledgements(eventId)
 *   POST /api/events/{eventId}/acknowledgements -> apiCreateAcknowledgement(eventId, payload)
 *   PUT  /api/acknowledgements/{id}/acknowledge -> apiAcknowledge(id)
 *   PUT  /api/acknowledgements/{id}/confirm     -> apiConfirmAcknowledgement(id)
 *
 * The acknowledge/confirm routes are open to all roles: the volunteer who
 * received the instruction is the one who has to confirm it.
 */
@RestController
@RequestMapping("/api")
public class AcknowledgementController {

    private final AcknowledgementService acknowledgementService;

    public AcknowledgementController(AcknowledgementService acknowledgementService) {
        this.acknowledgementService = acknowledgementService;
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/events/{eventId}/acknowledgements")
    public ResponseEntity<List<AcknowledgementResponse>> getByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(acknowledgementService.getByEventId(eventId));
    }

    /** 201 Created / 400 / 401 / 403 / 404. */
    @PostMapping("/events/{eventId}/acknowledgements")
    public ResponseEntity<AcknowledgementResponse> createAcknowledgement(
            @PathVariable Long eventId,
            @Valid @RequestBody AcknowledgementRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(acknowledgementService.createAcknowledgement(eventId, request));
    }

    /** Marks as Acknowledged. Takes no body. 200 OK / 401 / 404. */
    @PutMapping("/acknowledgements/{id}/acknowledge")
    public ResponseEntity<AcknowledgementResponse> acknowledge(@PathVariable Long id) {
        return ResponseEntity.ok(acknowledgementService.acknowledge(id));
    }

    /** Marks as Confirmed. Takes no body. 200 OK / 401 / 404. */
    @PutMapping("/acknowledgements/{id}/confirm")
    public ResponseEntity<AcknowledgementResponse> confirm(@PathVariable Long id) {
        return ResponseEntity.ok(acknowledgementService.confirm(id));
    }
}
