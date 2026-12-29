package com.safeevent.macro.config;

import com.safeevent.macro.security.JwtAuthenticationFilter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

/**
 * Security for the operational service.
 *
 * There are NO public endpoints here - this service issues nothing and has
 * nothing to show an anonymous caller. Every route needs a token that
 * micro-service signed.
 *
 * Role scheme (must stay in sync with com.safeevent.micro.user.entity.Role):
 *   ADMIN, ORGANIZER, VOLUNTEER, STAFF
 *
 * Two enforcement styles are used on purpose:
 *   1. URL/method rules below, for the broad read/write split.
 *   2. @PreAuthorize on individual controller methods, for the destructive
 *      operations that deserve the rule to sit next to the code.
 *
 * Read access is deliberately open to all four roles: a volunteer's own
 * dashboard, zone map and acknowledgement list are all GETs against these
 * endpoints, and the frontend loads them for every logged-in role.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity(prePostEnabled = true)
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .csrf(AbstractHttpConfigurer::disable)
            .cors(Customizer.withDefaults())
            .sessionManagement(session -> session
                    .sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                    .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                    .requestMatchers("/error").permitAll()
                    .requestMatchers("/actuator/health").permitAll()

                    // ----- Reads: any authenticated role -----
                    .requestMatchers(HttpMethod.GET, "/api/**")
                        .hasAnyRole("ADMIN", "ORGANIZER", "VOLUNTEER", "STAFF")

                    // ----- Issues: any role may raise and update one -----
                    // A volunteer or staff member reporting a problem from the
                    // field is the whole point of this feature.
                    .requestMatchers("/api/events/*/issues", "/api/issues/**")
                        .hasAnyRole("ADMIN", "ORGANIZER", "VOLUNTEER", "STAFF")

                    // ----- Acknowledgements: any role may acknowledge/confirm -----
                    .requestMatchers("/api/acknowledgements/**")
                        .hasAnyRole("ADMIN", "ORGANIZER", "VOLUNTEER", "STAFF")

                    .requestMatchers(HttpMethod.POST, "/api/volunteers/join").hasAnyRole("VOLUNTEER")
                    
                    // ----- Everything else that writes: ADMIN / ORGANIZER -----
                    // Creating events, zones, volunteers, staff and documents is
                    // an organiser responsibility.
                    .requestMatchers(HttpMethod.POST, "/api/**").hasAnyRole("ADMIN", "ORGANIZER")
                    .requestMatchers(HttpMethod.PUT, "/api/**").hasAnyRole("ADMIN", "ORGANIZER")
                    .requestMatchers(HttpMethod.PATCH, "/api/**").hasAnyRole("ADMIN", "ORGANIZER")

                    // DELETE is intentionally not listed here. It is enforced
                    // per-method with @PreAuthorize on the controllers, so the
                    // restriction is visible at the point of use.
                    .anyRequest().authenticated())
            .exceptionHandling(handling -> handling
                    .authenticationEntryPoint((request, response, ex) -> {
                        response.setStatus(HttpStatus.UNAUTHORIZED.value());
                        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                        response.getWriter().write(
                                "{\"status\":401,\"error\":\"Unauthorized\","
                                + "\"message\":\"Missing or invalid authentication token\"}");
                    })
                    .accessDeniedHandler((request, response, ex) -> {
                        response.setStatus(HttpStatus.FORBIDDEN.value());
                        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                        response.getWriter().write(
                                "{\"status\":403,\"error\":\"Forbidden\","
                                + "\"message\":\"You do not have permission for this action\"}");
                    }))
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
