package com.safeevent.macro.userref;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Getter;
import org.hibernate.annotations.Immutable;

/**
 * READ-ONLY projection of the `users` table, which micro-service owns.
 *
 * Why this exists: the existing schema has real foreign keys into users
 * (events.created_by, issues.reporter_id), and the original single-service
 * EventResponse/IssueResponse exposed `createdByName` and `reporterName`.
 * Preserving those fields means this service has to turn a user id into a
 * display name.
 *
 * Why it is NOT duplicated functionality: @Immutable makes Hibernate ignore any
 * attempt to write through this entity, and there is no password field, no role
 * handling and no authentication logic here. macro-service can display who
 * created an event; it cannot create, modify or authenticate a user. All of
 * that stays in micro-service, the only writer of this table.
 *
 * The alternative - calling micro-service over HTTP on every list request -
 * would add a runtime dependency between the services that the reference
 * architecture deliberately avoids.
 */
@Entity
@Immutable
@Table(name = "users")
@Getter
public class UserRef {

    @Id
    private Long id;

    @Column(name = "name")
    private String name;

    @Column(name = "email")
    private String email;
}
