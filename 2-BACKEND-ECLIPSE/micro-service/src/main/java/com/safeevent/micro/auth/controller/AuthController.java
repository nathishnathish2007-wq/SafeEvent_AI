package com.safeevent.micro.auth.controller;

import com.safeevent.micro.auth.dto.AuthResponse;
import com.safeevent.micro.auth.dto.LoginRequest;
import com.safeevent.micro.auth.dto.RegisterRequest;
import com.safeevent.micro.auth.dto.RegistrationResponse;
import com.safeevent.micro.auth.service.AuthService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Frontend contract (src/app/api.js):
 *   POST /api/auth/login    -> apiLogin(email, password)
 *   POST /api/auth/register -> apiRegister(payload)
 *
 * The token login returns is accepted by BOTH services - macro-service on 8082
 * verifies it with the same shared secret.
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    /**
     * 200 OK with a token and the user's database role.
     * 400 missing fields / 401 bad credentials /
     * 403 credentials correct but account PENDING or REJECTED.
     */
    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    /**
     * 201 Created with status PENDING and NO token.
     * 400 validation failure or a role that cannot be self-registered /
     * 409 the email is already taken.
     */
    @PostMapping("/register")
    public ResponseEntity<RegistrationResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }
}
