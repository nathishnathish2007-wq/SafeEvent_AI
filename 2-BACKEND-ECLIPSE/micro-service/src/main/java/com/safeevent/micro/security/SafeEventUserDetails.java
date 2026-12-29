package com.safeevent.micro.security;

import com.safeevent.micro.user.entity.AccountStatus;
import com.safeevent.micro.user.entity.User;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Collection;
import java.util.List;

/**
 * UserDetails that also carries the account's approval status and id, so the
 * JWT filter can enforce approval without a second database round trip.
 *
 * IMPORTANT - why isEnabled() always returns true:
 *
 * DaoAuthenticationProvider runs its pre-authentication checks (isEnabled,
 * isAccountNonLocked, ...) BEFORE it compares the password. If a PENDING
 * account reported itself as disabled, submitting any junk password against
 * that address would return "account disabled" instead of "bad credentials" -
 * turning the login form into an oracle for which email addresses have
 * registrations in flight.
 *
 * So the approval gate is enforced explicitly, AFTER the password check, in
 * AuthService.login(), and again in JwtAuthenticationFilter via
 * {@link #getAccountStatus()}. Spring's own flag stays out of it.
 */
public class SafeEventUserDetails implements UserDetails {

    private final Long id;
    private final String email;
    private final String passwordHash;
    private final AccountStatus accountStatus;
    private final List<GrantedAuthority> authorities;

    public SafeEventUserDetails(User user) {
        this.id = user.getId();
        this.email = user.getEmail();
        this.passwordHash = user.getPassword();
        this.accountStatus = user.accountStatus();
        this.authorities = List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
    }

    public Long getId() {
        return id;
    }

    public AccountStatus getAccountStatus() {
        return accountStatus;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public String getUsername() {
        return email;
    }

    @Override
    public boolean isAccountNonExpired() {
        return true;
    }

    @Override
    public boolean isAccountNonLocked() {
        return true;
    }

    @Override
    public boolean isCredentialsNonExpired() {
        return true;
    }

    /** Always true on purpose - see the class comment. */
    @Override
    public boolean isEnabled() {
        return true;
    }
}
