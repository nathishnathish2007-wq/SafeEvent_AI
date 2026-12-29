package com.safeevent.macro.issue.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Maps the existing `issues` table. `reporter_id` is the plain users.id column
 * (see Event for why the @ManyToOne to User is gone); the value comes from the
 * reporting user's JWT.
 */
@Entity
@Table(name = "issues")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Issue {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "issue_id", unique = true, nullable = false)
    private String issueId;

    private String type;

    private String priority;

    @Column(nullable = false)
    private String title;

    private String zone;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Builder.Default
    private String status = "Submitted";

    @Column(name = "reporter_id")
    private Long reporterId;

    @Column(name = "event_id")
    private Long eventId;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
