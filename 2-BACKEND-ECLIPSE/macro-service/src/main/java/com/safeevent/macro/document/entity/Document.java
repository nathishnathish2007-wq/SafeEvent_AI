package com.safeevent.macro.document.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

/** Maps the existing `documents` table. */
@Entity
@Table(name = "documents")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doc_id", unique = true, nullable = false)
    private String docId;

    @Column(nullable = false)
    private String title;

    private String category;

    @Builder.Default
    private String version = "1.0";

    private LocalDate uploadDate;

    @Builder.Default
    private String status = "Draft";

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "event_id")
    private Long eventId;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.uploadDate == null) {
            this.uploadDate = LocalDate.now();
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
