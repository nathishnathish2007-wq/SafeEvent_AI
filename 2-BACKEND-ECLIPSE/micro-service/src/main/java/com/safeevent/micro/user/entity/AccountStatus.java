package com.safeevent.micro.user.entity;

/**
 * Approval state of an account, stored in users.status.
 *
 * SafeEvent holds confidential venue layouts, emergency procedures and staff
 * rosters, so self-registration creates a REQUEST, not access. A newly signed
 * up organiser or staff member lands in PENDING and cannot log in until an
 * administrator approves them.
 *
 *   PENDING   registered, awaiting administrator review  -> login refused
 *   APPROVED  reviewed and allowed                       -> login permitted
 *   REJECTED  registration refused                       -> login refused
 */
public enum AccountStatus {

    PENDING,
    APPROVED,
    REJECTED;

    /**
     * Reads the column defensively.
     *
     * Accounts seeded before the approval workflow existed carry the legacy
     * value 'Active'. migration_v2_account_approval.sql rewrites those to
     * APPROVED, but this mapping means the services behave correctly even if
     * that migration has not been run yet - an existing trusted account is
     * never locked out by a deployment ordering accident.
     *
     * Anything unrecognised is treated as PENDING: an unknown status is not a
     * reason to grant access.
     */
    public static AccountStatus fromDb(String raw) {
        if (raw == null || raw.isBlank()) {
            return PENDING;
        }
        String value = raw.trim();
        if (value.equalsIgnoreCase("Active")) {
            return APPROVED;
        }
        for (AccountStatus status : values()) {
            if (status.name().equalsIgnoreCase(value)) {
                return status;
            }
        }
        return PENDING;
    }

    public boolean isApproved() {
        return this == APPROVED;
    }
}
