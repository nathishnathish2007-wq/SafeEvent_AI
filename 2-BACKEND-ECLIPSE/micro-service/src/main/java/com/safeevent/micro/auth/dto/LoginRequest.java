package com.safeevent.micro.auth.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/** Body of POST /api/auth/login - matches apiLogin(email, password). */
@Data
public class LoginRequest {

    @NotBlank(message = "Email is required")
    private String email;

    @NotBlank(message = "Password is required")
    private String password;
}
