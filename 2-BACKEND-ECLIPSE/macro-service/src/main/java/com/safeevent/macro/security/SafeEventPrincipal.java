package com.safeevent.macro.security;

/**
 * The authenticated caller, reconstructed purely from JWT claims.
 *
 * Controllers use this instead of hitting the database for "who is calling?",
 * which is what keeps macro-service stateless with respect to identity.
 *
 * @param userId users.id - written to created_by / reporter_id columns
 * @param email  token subject, also the Spring Security principal name
 * @param name   display name
 * @param role   ADMIN | ORGANIZER | VOLUNTEER | STAFF
 * @param status account approval state; only APPROVED reaches a controller
 */
public record SafeEventPrincipal(Long userId, String email, String name, String role, String status) {
}
