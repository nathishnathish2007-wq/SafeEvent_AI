package com.safeevent.macro.document.repository;

import com.safeevent.macro.document.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentRepository extends JpaRepository<Document, Long> {

    List<Document> findByEventId(Long eventId);

    Optional<Document> findByDocId(String docId);

    List<Document> findByCategory(String category);

    long countByEventId(Long eventId);

    long countByEventIdAndStatus(Long eventId, String status);

    boolean existsByDocId(String docId);
}
