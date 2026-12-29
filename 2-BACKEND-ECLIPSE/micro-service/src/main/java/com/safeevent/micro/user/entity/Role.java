package com.safeevent.micro.user.entity;

/**
 * Matches the ENUM('ADMIN','ORGANIZER','VOLUNTEER','STAFF') column in the
 * existing `users` table, and the ROLE_MAP in the frontend's LoginPage
 * (ADMIN -> org, ORGANIZER -> ad, VOLUNTEER -> vol, STAFF -> stf).
 *
 * macro-service enforces these same names in its SecurityConfig via
 * hasAnyRole(...). If a role is added here it must be added there too.
 */
public enum Role {
    ADMIN,
    ORGANIZER,
    VOLUNTEER,
    STAFF
}
