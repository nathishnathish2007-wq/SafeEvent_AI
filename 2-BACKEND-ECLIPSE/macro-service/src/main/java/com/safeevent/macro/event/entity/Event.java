package com.safeevent.macro.event.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Maps the existing `events` table.
 *
 * One deliberate change from the single-service version: `createdBy` was a
 * @ManyToOne to com.safeevent.user.entity.User. macro-service has no User
 * entity, so it is now the plain `created_by` BIGINT column. The database
 * foreign key events.created_by -> users.id is untouched and still enforced by
 * MySQL; only the JPA association is gone. The id itself comes from the JWT's
 * userId claim, so it is still always correct.
 *
 * Display names are resolved separately through
 * com.safeevent.macro.userref.UserDirectory.
 */
@Entity
@Table(name = "events")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Event {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Human-facing identifier shown in the UI, e.g. EVT-001. */
    @Column(name = "event_id", unique = true, nullable = false)
    private String eventId;

    @Column(nullable = false)
    private String name;

    private String type;
    private String city;
    private String state;
    private LocalDate date;
    private String venue;
    private String address;
    private String country;
    private Integer capacity;
    private Integer zonesCount;
    private Integer entryGates;
    private Integer exitGates;
    private Double lat;
    private Double lng;
    private String dims;

    @Builder.Default
    private String status = "Planning";

    @Builder.Default
    private Integer attendancePredicted = 0;

    @Builder.Default
    private String crowdDensity = "Unknown";

    @Builder.Default
    private Integer confidence = 0;

    @Builder.Default
    private Integer staffRequired = 0;

    @Builder.Default
    private Integer volunteersRequired = 0;

    private Integer attendanceActual;
    @Column(name = "staff_used")
    private Integer staffUsed;

    @Column(name = "volunteers_used")
    private Integer volunteersUsed;

    @Column(name = "volunteers_present")
    private Integer volunteersPresent;

    @Column(name = "staff_history", columnDefinition = "TEXT")
    private String staffHistory;

    @Column(columnDefinition = "TEXT")
    private String description;

    private String organizerDetails;
    private String emergencyContact;
    private String medicalAvailability;
    private String securityAvailability;
    private String startTime;
    private String endTime;
    private String dayType;

    /** users.id of the organiser who created this event. See class comment. */
    @Column(name = "created_by")
    private Long createdBy;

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
