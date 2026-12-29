package com.safeevent.micro.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Response to POST /api/auth/register.
 *
 * Note what is NOT here: a token. Registration creates a request for access,
 * not access itself. The account is saved with status PENDING and stays unable
 * to log in until an administrator approves it, so issuing a JWT at this point
 * would hand out exactly the privilege the approval step exists to withhold.
 */
@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class RegistrationResponse {

    private Long userId;
    private String email;
    private String name;
    private String role;

    /** Always PENDING for a self-registration. */
    private String status;

    /** Human-readable text the sign-up screen shows verbatim. */
    private String message;
}
