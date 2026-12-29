package com.safeevent.micro.auth.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Data;

/**
 * Body of POST /api/auth/register.
 *
 * Only ORGANIZER and STAFF may be requested. ADMIN and VOLUNTEER are rejected
 * here by @Pattern and again in AuthService - the annotation gives a clean 400
 * for an honest typo, the service check is the one that actually enforces the
 * rule against a crafted request.
 *
 * Note the spelling: the UI says "Organiser", the database ENUM says
 * 'ORGANIZER'. The wire value is the database spelling; AuthService also
 * accepts ORGANISER and normalises it, so neither spelling can trip a caller.
 */
@Data
public class RegisterRequest {

    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    private String email;

    @NotBlank(message = "Password is required")
    @Size(min = 6, message = "Password must be at least 6 characters")
    private String password;

    @NotBlank(message = "Name is required")
    @Size(min = 2, max = 100, message = "Name must be between 2 and 100 characters")
    private String name;

    @NotBlank(message = "Role is required")
    @Pattern(regexp = "(?i)ORGANI[SZ]ER|STAFF",
             message = "You may only request an Organiser or Staff account")
    private String role;

    private String phone;
}
