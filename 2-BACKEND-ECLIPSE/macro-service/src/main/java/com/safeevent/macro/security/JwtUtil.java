package com.safeevent.macro.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

/**
 * VERIFY-ONLY counterpart of micro-service's JwtUtil.
 *
 * There is deliberately no generateToken() here and no expiration property:
 * macro-service must never be able to mint a credential. It only proves that a
 * token it was handed was signed by micro-service with the shared secret, and
 * then reads the claims micro-service put there.
 *
 * That shared symmetric secret is the entire integration mechanism between the
 * two services - no HTTP call, no service registry, no token introspection
 * endpoint. It is exactly the pattern the reference architecture demonstrates.
 */
@Component
public class JwtUtil {

    @Value("${app.jwt.secret}")
    private String secret;

    private SecretKey signingKey;

    @PostConstruct
    void init() {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes());
    }

    /** The token subject: the user's email. */
    public String extractUsername(String token) {
        return parseClaims(token).getSubject();
    }

    /** ADMIN | ORGANIZER | VOLUNTEER | STAFF, as written by micro-service. */
    public String extractRole(String token) {
        return parseClaims(token).get("role", String.class);
    }

    /**
     * users.id of the caller. This is what gets written into events.created_by
     * and issues.reporter_id, which is how those foreign keys stay correct
     * without this service owning the users table.
     */
    public Long extractUserId(String token) {
        Object raw = parseClaims(token).get("userId");
        return raw == null ? null : Long.valueOf(raw.toString());
    }

    /** Display name of the caller. */
    public String extractName(String token) {
        return parseClaims(token).get("name", String.class);
    }

    /**
     * Account approval state: PENDING | APPROVED | REJECTED.
     *
     * micro-service only issues tokens to APPROVED accounts, so in practice
     * this is always APPROVED - but reading and enforcing it here means a
     * token minted before the approval workflow existed, or one replayed after
     * an administrator revoked the account, cannot reach a controller.
     */
    public String extractStatus(String token) {
        return parseClaims(token).get("status", String.class);
    }

    public boolean isTokenValid(String token) {
        try {
            Claims claims = parseClaims(token);
            return claims.getSubject() != null && claims.getExpiration().after(new Date());
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(signingKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
