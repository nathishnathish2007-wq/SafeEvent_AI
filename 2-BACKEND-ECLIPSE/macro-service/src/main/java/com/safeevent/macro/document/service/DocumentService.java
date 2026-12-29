package com.safeevent.macro.document.service;

import com.safeevent.macro.document.dto.DocumentRequest;
import com.safeevent.macro.document.dto.DocumentResponse;
import com.safeevent.macro.document.entity.Document;
import com.safeevent.macro.document.repository.DocumentRepository;
import com.safeevent.macro.event.repository.EventRepository;
import com.safeevent.macro.exception.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
public class DocumentService {

    private static final String DRAFT = "Draft";
    private static final String PUBLISHED = "Published";

    private final DocumentRepository documentRepository;
    private final EventRepository eventRepository;

    public DocumentService(DocumentRepository documentRepository, EventRepository eventRepository) {
        this.documentRepository = documentRepository;
        this.eventRepository = eventRepository;
    }

    @Transactional(readOnly = true)
    public List<DocumentResponse> getDocumentsByEventId(Long eventId) {
        requireEvent(eventId);
        return documentRepository.findByEventId(eventId).stream()
                .map(this::mapToResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public DocumentResponse getDocumentById(Long id) {
        return mapToResponse(findDocument(id));
    }

    @Transactional
    public DocumentResponse createDocument(Long eventId, DocumentRequest request) {
        requireEvent(eventId);

        String title = request.getTitle() != null && !request.getTitle().isBlank()
                ? request.getTitle().trim() : "Untitled";
        String version = request.getVersion() != null && !request.getVersion().isBlank()
                ? request.getVersion().trim() : "1.0";

        Document document = Document.builder()
                .docId(nextDocId())
                .title(title)
                .category(request.getCategory())
                .version(version)
                .description(request.getDescription())
                .status(DRAFT)
                .eventId(eventId)
                .build();

        return mapToResponse(documentRepository.save(document));
    }

    /** Partial update - null fields are left unchanged. */
    @Transactional
    public DocumentResponse updateDocument(Long id, DocumentRequest request) {
        Document document = findDocument(id);

        if (request.getTitle() != null) document.setTitle(request.getTitle());
        if (request.getCategory() != null) document.setCategory(request.getCategory());
        if (request.getVersion() != null) document.setVersion(request.getVersion());
        if (request.getDescription() != null) document.setDescription(request.getDescription());

        return mapToResponse(documentRepository.save(document));
    }

    /** Flips Draft <-> Published. */
    @Transactional
    public DocumentResponse toggleDocumentStatus(Long id) {
        Document document = findDocument(id);
        document.setStatus(DRAFT.equals(document.getStatus()) ? PUBLISHED : DRAFT);
        return mapToResponse(documentRepository.save(document));
    }

    @Transactional
    public void deleteDocument(Long id) {
        documentRepository.delete(findDocument(id));
    }

    /**
     * Next DOC-nnn. doc_id is UNIQUE across the table, so the sequence is
     * global. The previous "DOC-" + currentTimeMillis() % 1000 scheme collided
     * roughly once every thousand milliseconds of wall-clock time.
     */
    private String nextDocId() {
        long total = documentRepository.count();
        int next = (int) total + 1;
        String candidate = String.format("DOC-%03d", next);
        while (documentRepository.existsByDocId(candidate)) {
            next++;
            candidate = String.format("DOC-%03d", next);
        }
        return candidate;
    }

    private void requireEvent(Long eventId) {
        if (!eventRepository.existsById(eventId)) {
            throw new ResourceNotFoundException("Event not found with id: " + eventId);
        }
    }

    private Document findDocument(Long id) {
        return documentRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Document not found with id: " + id));
    }

    private DocumentResponse mapToResponse(Document document) {
        return DocumentResponse.builder()
                .id(document.getId())
                .docId(document.getDocId())
                .title(document.getTitle())
                .category(document.getCategory())
                .version(document.getVersion())
                .uploadDate(document.getUploadDate())
                .status(document.getStatus())
                .description(document.getDescription())
                .eventId(document.getEventId())
                .build();
    }
}
