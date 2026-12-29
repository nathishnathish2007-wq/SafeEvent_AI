package com.safeevent.macro.security;

import com.safeevent.macro.exception.UnauthorizedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Small helper so controllers and services can ask "who is calling?" without
 * repeating SecurityContextHolder plumbing everywhere.
 */
@Component
public class CurrentUser {

    /** The caller, from the JWT claims. Never null on an authenticated route. */
    public SafeEventPrincipal require() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof SafeEventPrincipal principal)) {
            throw new UnauthorizedException("No authenticated user in the security context");
        }
        return principal;
    }

    /** users.id of the caller, for foreign key columns. */
    public Long userId() {
        return require().userId();
    }

    /** Email of the caller. */
    public String email() {
        return require().email();
    }
}
