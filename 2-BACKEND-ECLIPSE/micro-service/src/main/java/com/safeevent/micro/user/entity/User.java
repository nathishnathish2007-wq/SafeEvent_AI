package com.safeevent.micro.user.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Maps the existing `users` table. This entity exists ONLY in micro-service -
 * macro-service has no User entity and never authenticates anyone.
 */
@Entity
@Table(name = "users")
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String email;

    /**
     * BCrypt hash, never plain text. @JsonIgnore guarantees it cannot leak
     * through any response that happens to serialise this entity directly.
     */
    @Column(nullable = false)
    @JsonIgnore
    private String password;

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    private Role role;

    private String phone;

    /**
     * Approval state. Held as a String rather than @Enumerated because the
     * column predates the approval workflow and legacy rows contain 'Active';
     * {@link AccountStatus#fromDb(String)} normalises on read, so an
     * un-migrated database cannot throw an enum conversion error at startup.
     */
    @Builder.Default
    private String status = AccountStatus.PENDING.name();

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;

    /** Normalised approval state. Never null. */
    @Transient
    public AccountStatus accountStatus() {
        return AccountStatus.fromDb(this.status);
    }

    public void setAccountStatus(AccountStatus accountStatus) {
        this.status = accountStatus.name();
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
        if (this.status == null || this.status.isBlank()) {
            this.status = AccountStatus.PENDING.name();
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}
