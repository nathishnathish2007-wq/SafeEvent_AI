package com.safeevent.macro.acknowledgement.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/** Maps the existing `acknowledgements` table. */
@Entity
@Table(name = "acknowledgements")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Acknowledgement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ack_id", unique = true, nullable = false)
    private String ackId;

    private String type;

    @Column(columnDefinition = "TEXT")
    private String message;

    private String sender;

    /** Wall-clock time the message was broadcast, e.g. "08:15:02". */
    private String time;

    @Builder.Default
    private String status = "Pending";

    @Column(name = "event_id")
    private Long eventId;

    /** Recipient's users.id, or null for a broadcast to everyone. */
    @Column(name = "user_id")
    private Long userId;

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
