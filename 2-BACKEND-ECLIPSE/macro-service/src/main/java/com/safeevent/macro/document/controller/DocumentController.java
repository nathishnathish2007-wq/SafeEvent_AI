package com.safeevent.macro.document.controller;

import com.safeevent.macro.document.dto.DocumentRequest;
import com.safeevent.macro.document.dto.DocumentResponse;
import com.safeevent.macro.document.service.DocumentService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * Frontend contract (src/app/api.js):
 *   GET    /api/events/{eventId}/documents   -> apiGetDocuments(eventId)
 *   POST   /api/events/{eventId}/documents   -> apiCreateDocument(eventId, payload)
 *   PUT    /api/documents/{id}               -> apiUpdateDocument(id, payload)
 *   PUT    /api/documents/{id}/toggle-status -> apiToggleDocumentStatus(id)
 *   DELETE /api/documents/{id}               -> apiDeleteDocument(id)
 */
@RestController
@RequestMapping("/api")
public class DocumentController {

    private final DocumentService documentService;

    public DocumentController(DocumentService documentService) {
        this.documentService = documentService;
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/events/{eventId}/documents")
    public ResponseEntity<List<DocumentResponse>> getDocumentsByEventId(@PathVariable Long eventId) {
        return ResponseEntity.ok(documentService.getDocumentsByEventId(eventId));
    }

    /** 200 OK / 401 / 404. */
    @GetMapping("/documents/{id}")
    public ResponseEntity<DocumentResponse> getDocumentById(@PathVariable Long id) {
        return ResponseEntity.ok(documentService.getDocumentById(id));
    }

    /** 201 Created / 400 / 401 / 403 / 404. */
    @PostMapping("/events/{eventId}/documents")
    public ResponseEntity<DocumentResponse> createDocument(@PathVariable Long eventId,
                                                            @Valid @RequestBody DocumentRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(documentService.createDocument(eventId, request));
    }

    /** 200 OK / 400 / 401 / 403 / 404. */
    @PutMapping("/documents/{id}")
    public ResponseEntity<DocumentResponse> updateDocument(@PathVariable Long id,
                                                            @Valid @RequestBody DocumentRequest request) {
        return ResponseEntity.ok(documentService.updateDocument(id, request));
    }

    /** Draft <-> Published. Takes no body. 200 OK / 401 / 403 / 404. */
    @PutMapping("/documents/{id}/toggle-status")
    public ResponseEntity<DocumentResponse> toggleDocumentStatus(@PathVariable Long id) {
        return ResponseEntity.ok(documentService.toggleDocumentStatus(id));
    }

    /** 204 No Content / 401 / 403 / 404. */
    @PreAuthorize("hasAnyRole('ADMIN','ORGANIZER')")
    @DeleteMapping("/documents/{id}")
    public ResponseEntity<Void> deleteDocument(@PathVariable Long id) {
        documentService.deleteDocument(id);
        return ResponseEntity.noContent().build();
    }
}
