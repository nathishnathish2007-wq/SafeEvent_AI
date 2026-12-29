package com.safeevent.micro.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Response for a successful login.
 *
 * Field names are fixed by the frontend: api.js stores `token`, and LoginPage
 * reads res.role / res.email / res.name / res.userId to build its session.
 * `status` is included so the client can display it; it is always APPROVED,
 * because login does not get this far otherwise.
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AuthResponse {
    private String token;
    private String email;
    private String name;
    private String role;
    private Long userId;
    private String status;
}
