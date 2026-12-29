package com.safeevent.macro.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Stateless JWT verification.
 *
 * Unlike micro-service's filter, this one does NOT load a UserDetailsService
 * and does NOT touch the database. macro-service has no users table of its own,
 * and everything Spring Security needs - the principal, the granted authority
 * and the approval status - comes straight out of the token's claims.
 * micro-service already verified the password AND the approval status when it
 * issued that token, and the shared secret proves the token is genuine.
 *
 * The approval check below is what stops a PENDING organiser from calling
 * organiser APIs directly with a hand-crafted request. It costs nothing: the
 * status travels in the signed token, so it cannot be tampered with, and no
 * network call back to micro-service is needed to read it.
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String HEADER = "Authorization";
    private static final String PREFIX = "Bearer ";
    private static final String APPROVED = "APPROVED";

    private final JwtUtil jwtUtil;

    public JwtAuthenticationFilter(JwtUtil jwtUtil) {
        this.jwtUtil = jwtUtil;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain)
            throws ServletException, IOException {

        String header = request.getHeader(HEADER);

        if (header == null || !header.startsWith(PREFIX)) {
            filterChain.doFilter(request, response);
            return;
        }

        try {
            String token = header.substring(PREFIX.length());

            if (SecurityContextHolder.getContext().getAuthentication() == null && jwtUtil.isTokenValid(token)) {
                String status = jwtUtil.extractStatus(token);

                // Only an APPROVED account may act here. A token minted before
                // the approval workflow shipped carries no status claim; those
                // are rejected too, so the holder simply signs in again and
                // gets a current one.
                if (APPROVED.equalsIgnoreCase(status)) {
                    String email = jwtUtil.extractUsername(token);
                    String role = jwtUtil.extractRole(token);
                    if (role == null || role.isBlank()) {
                        role = "VOLUNTEER";
                    }

                    SafeEventPrincipal principal = new SafeEventPrincipal(
                            jwtUtil.extractUserId(token), email, jwtUtil.extractName(token),
                            role, APPROVED);

                    List<SimpleGrantedAuthority> authorities =
                            List.of(new SimpleGrantedAuthority("ROLE_" + role));

                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(principal, null, authorities);
                    authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authentication);
                }
            }
        } catch (Exception ex) {
            // Bad signature, expired, or malformed: stay unauthenticated and
            // let SecurityConfig's entry point produce a clean JSON 401.
            SecurityContextHolder.clearContext();
        }

        filterChain.doFilter(request, response);
    }
}
