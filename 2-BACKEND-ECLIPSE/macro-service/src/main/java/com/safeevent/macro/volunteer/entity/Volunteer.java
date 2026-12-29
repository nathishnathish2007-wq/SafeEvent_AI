package com.safeevent.macro.volunteer.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Maps the existing `volunteers` table.
 *
 * `user_id` is the plain column rather than a @ManyToOne to User, because the
 * users table belongs to micro-service. The database foreign key
 * volunteers.user_id -> users.id is unchanged.
 */
@Entity
@Table(name = "volunteers")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Volunteer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "volunteer_id", unique = true, nullable = false)
    private String volunteerId;

    @Column(nullable = false)
    private String name;

    private String email;
    private String phone;
    private String role;
    private String zone;
    private String shift;
    private String attendance;
    private String status;

    @Column(name = "event_id")
    private Long eventId;

    /** users.id when this volunteer also has a login account, otherwise null. */
    @Column(name = "user_id")
    private Long userId;

    /**
     * staff.id of the staff member this volunteer reports to, or null when
     * unassigned. Added by 1-DATABASE-SQL/migration_v2_account_approval.sql;
     * the foreign key uses ON DELETE SET NULL, so removing a staff member
     * leaves their volunteers in place but unsupervised.
     */
    @Column(name = "assigned_staff_id")
    private Long assignedStaffId;

    @Column(name = "session_device_id")
    private String sessionDeviceId;

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.status == null) {
            this.status = "Active";
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
