package com.safeevent.micro.security;

import com.safeevent.micro.user.entity.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;
import java.util.function.Function;

/**
 * micro-service is the ONLY component in the system that issues tokens.
 * macro-service has a JwtUtil too, but that one deliberately has no
 * generateToken(): it can verify a signature and read claims, nothing more.
 *
 * The claims written here are exactly what macro-service needs to authorise a
 * request without a database lookup or a call back to this service:
 *   sub    -> email        (used as the Spring Security principal name)
 *   userId -> users.id     (written into created_by / reporter_id columns)
 *   role   -> ADMIN|ORGANIZER|VOLUNTEER|STAFF
 *   name   -> display name
 *   status -> APPROVED     (always: login refuses to issue a token otherwise)
 *
 * The status claim looks redundant here - and it is, for this service. It
 * exists for macro-service, which has no users table and therefore no other way
 * to refuse a request from an account that was never approved.
 */
@Component
public class JwtUtil {

    @Value("${app.jwt.secret}")
    private String secret;

    @Value("${app.jwt.expiration}")
    private long jwtExpiration;

    private SecretKey signingKey;

    @PostConstruct
    void init() {
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes());
    }

    private SecretKey key() {
        return signingKey;
    }

    /** Signs a token for a freshly authenticated user. */
    public String generateToken(User user) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + jwtExpiration);

        return Jwts.builder()
                .subject(user.getEmail())
                .claim("userId", user.getId())
                .claim("role", user.getRole() != null ? user.getRole().name() : "VOLUNTEER")
                .claim("name", user.getName())
                .claim("status", user.accountStatus().name())
                .issuedAt(now)
                .expiration(expiry)
                .signWith(key())
                .compact();
    }

    public String extractUsername(String token) {
        return extractClaim(token, Claims::getSubject);
    }

    public String extractRole(String token) {
        return extractClaim(token, claims -> claims.get("role", String.class));
    }

    public String extractStatus(String token) {
        return extractClaim(token, claims -> claims.get("status", String.class));
    }

    public Long extractUserId(String token) {
        return extractClaim(token, claims -> {
            Object raw = claims.get("userId");
            return raw == null ? null : Long.valueOf(raw.toString());
        });
    }

    public <T> T extractClaim(String token, Function<Claims, T> resolver) {
        return resolver.apply(parseClaims(token));
    }

    /** True only if the signature checks out, the subject matches and it has not expired. */
    public boolean isTokenValid(String token, String expectedEmail) {
        try {
            Claims claims = parseClaims(token);
            return expectedEmail.equals(claims.getSubject())
                    && claims.getExpiration().after(new Date());
        } catch (JwtException | IllegalArgumentException ex) {
            return false;
        }
    }

    private Claims parseClaims(String token) {
        return Jwts.parser()
                .verifyWith(key())
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }
}
